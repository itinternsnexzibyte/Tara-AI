import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { cn, ErrorState, Skeleton } from "@tara/ui";
import { ProjectPicture } from "../../components/ProjectPicture.js";
import { Reveal } from "../../components/Reveal.js";
import { ListingBadges, ListingPhoto, SaveButton } from "../../components/ListingCard.js";
import { useBrowse, useCatalogue, type ProjectSummary } from "../../lib/catalogue.js";
import { listingUrl, priceText, specs, TYPE_NAMES, useFacets, useListings, type Listing } from "../../lib/listings.js";

const wrap = "mx-auto max-w-[1440px] px-4 sm:px-8";
const h2 = "text-balance font-display text-[38px] font-medium leading-[42px] tracking-[-0.015em] sm:text-[52px] sm:leading-[54px]";
const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-ivory";

/** Marks pictures that stand in for a property whose own photographs are not uploaded yet. */
function SampleNote({ project }: { project: ProjectSummary }) {
  return project.images.length ? null : <span className="absolute bottom-3 left-3 bg-ivory px-2 py-1 text-[12px] leading-4 text-ink">Illustrative photo</span>;
}

type Featured = { listing: Listing; project?: undefined } | { project: ProjectSummary; listing?: undefined };

function FeaturedCard({ item, large }: { item: Featured; large?: boolean }) {
  return item.listing ? <FeaturedListing listing={item.listing} large={large} /> : <FeaturedProject project={item.project} large={large} />;
}

function FeaturedListing({ listing: l, large }: { listing: Listing; large?: boolean }) {
  return (
    <article className="group relative">
      <Link to={listingUrl(l)} className={cn("block", ring)}>
        <div className={cn("relative overflow-hidden bg-beige", large ? "aspect-[4/3] lg:aspect-[16/11]" : "aspect-[4/3]")}>
          <ListingPhoto src={l.images[0]} alt="" sizes={large ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 34vw, (min-width: 640px) 50vw, 100vw"} className="h-full w-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.035]" />
          <ListingBadges listing={l} className="absolute left-3 top-3" />
        </div>
        <div className="mt-4 flex items-start justify-between gap-6 border-b border-line pb-5">
          <div>
            <h3 className={cn("font-display font-medium transition-colors group-hover:text-burgundy", large ? "text-[34px] leading-10" : "text-[26px] leading-8")}>{l.title}</h3>
            <p className="mt-1 text-[15px] text-muted">{[l.location?.name, ...specs(l).slice(0, 3)].filter(Boolean).join(", ")}</p>
          </div>
          <p className="max-w-[45%] shrink-0 pt-2 text-right text-[15px] font-semibold tabular-nums">{priceText(l)}</p>
        </div>
      </Link>
      <SaveButton listing={l} className="absolute right-3 top-3 bg-ivory text-ink hover:text-burgundy" />
    </article>
  );
}

function FeaturedProject({ project, large }: { project: ProjectSummary; large?: boolean }) {
  return (
    <Link to={`/projects/${project.slug}`} className={cn("group block", ring)}>
      <div className={cn("relative overflow-hidden bg-beige", large ? "aspect-[4/3] lg:aspect-[16/11]" : "aspect-[4/3]")}>
        <ProjectPicture
          name={project.name}
          image={project.images[0]}
          theme={project.heroTheme}
          sizes={large ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 34vw, (min-width: 640px) 50vw, 100vw"}
          className="h-full w-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.035]"
        />
        <SampleNote project={project} />
      </div>
      <div className="mt-4 flex items-start justify-between gap-6 border-b border-line pb-5">
        <div>
          <h3 className={cn("font-display font-medium transition-colors group-hover:text-burgundy", large ? "text-[34px] leading-10" : "text-[26px] leading-8")}>{project.name}</h3>
          <p className="mt-1 text-[15px] text-muted">{`${project.location.name}, ${project.configurations}`}</p>
        </div>
        <p className="shrink-0 pt-1.5 text-right text-[15px] font-semibold tabular-nums">
          <span className="block text-[13px] font-normal text-muted">From</span>
          {formatPriceInr(project.minPricePaise)}
        </p>
      </div>
    </Link>
  );
}

function Featured() {
  const [type, setType] = useState("");
  const browse = useBrowse();
  const facets = useFacets();
  const projects = useCatalogue();
  const listed = useListings(`sort=relevance&purpose=SALE&limit=4${type ? `&propertyType=${type}` : ""}`, browse.hasListings);
  // Individual properties come first; projects stand in until some are listed
  const all: Featured[] = browse.hasListings
    ? (listed.data?.items ?? []).map((listing) => ({ listing }))
    : (projects.data?.items ?? []).filter((p) => !type || p.propertyType === type).map((project) => ({ project }));
  // Only offer types that have something to show
  const offered = browse.hasListings ? (facets.data?.propertyTypes.map((t) => t.value) ?? []) : (projects.data?.items.map((p) => p.propertyType) ?? []);
  const types = Object.keys(TYPE_NAMES).filter((t) => offered.includes(t));
  const [first, ...rest] = all;
  const isLoading = facets.isLoading || (browse.hasListings ? listed.isLoading : projects.isLoading);
  const error = browse.hasListings ? listed.error : projects.error;
  const refetch = () => (browse.hasListings ? listed.refetch() : projects.refetch());
  if (!isLoading && !error && !all.length && !type) return null;

  return (
    <section className={cn(wrap, "pt-24 lg:pt-36")} aria-labelledby="featured">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <h2 id="featured" className={cn(h2, "lg:col-span-7")}>
          Exceptional Properties. Extraordinary Possibilities.
        </h2>
        <p className="max-w-md text-[17px] leading-7 text-muted lg:col-span-4 lg:col-start-9">
          Explore carefully selected properties in Hyderabad&apos;s most desirable neighbourhoods.
        </p>
      </div>
      {types.length > 1 && (
        <div role="group" aria-label="Show" className="-mx-4 mt-10 flex gap-7 overflow-x-auto border-b border-line px-4 text-[15px] font-medium sm:mx-0 sm:px-0">
          {[{ value: "", label: "All" }, ...types.map((t) => ({ value: t, label: TYPE_NAMES[t] }))].map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={type === t.value}
              onClick={() => setType(t.value)}
              className={cn("-mb-px h-12 shrink-0 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus", type === t.value ? "border-gold text-ink" : "border-transparent text-muted hover:text-ink")}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {isLoading ? (
        <div className="mt-10 grid gap-8 lg:grid-cols-12" aria-label="Loading properties">
          <Skeleton className="aspect-[4/3] w-full lg:col-span-7" />
          <Skeleton className="aspect-[4/3] w-full lg:col-span-5" />
        </div>
      ) : error ? (
        <div className="mt-10">
          <ErrorState message="Could not load the featured properties." onRetry={() => refetch()} />
        </div>
      ) : (
        <div className="mt-10 grid gap-x-10 gap-y-12 lg:grid-cols-12">
          {first && (
            <div className="grid content-start gap-10 lg:col-span-7 lg:gap-20">
              <FeaturedCard item={first} large />
              {rest[2] && (
                <div className="hidden lg:block lg:w-3/4 lg:justify-self-end">
                  <FeaturedCard item={rest[2]} />
                </div>
              )}
            </div>
          )}
          <div className="grid content-start gap-10 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:pl-10 lg:pt-28">
            {rest.slice(0, 2).map((p) => (
              <FeaturedCard key={(p.listing ?? p.project).id} item={p} />
            ))}
          </div>
        </div>
      )}
      <Link to={type ? browse.type(type).to : browse.hasListings ? "/properties" : "/projects"} className={cn("group mt-10 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-burgundy", ring)}>
        View all {type ? TYPE_NAMES[type]!.toLowerCase() : "properties"} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </section>
  );
}

/** Areas the business wants to be known for, whether or not something is listed there today. */
const AREAS = ["Kokapet", "Financial District", "Gachibowli", "HITEC City", "Madhapur", "Jubilee Hills", "Banjara Hills", "Narsingi", "Tellapur", "Kondapur", "Mokila", "Shankarpally"];

function Locations() {
  const browse = useBrowse();
  const others = browse.areas.filter((n) => !AREAS.includes(n) && browse.area(n).count > 0);
  return (
    <section className="mt-28 bg-beige lg:mt-40" aria-labelledby="locations">
      <div className={cn(wrap, "py-20 lg:py-28")}>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="locations" className={h2}>
              Where in Hyderabad?
            </h2>
            <p className="mt-5 max-w-sm text-[17px] leading-7 text-muted">Choose an area to see what is available. If nothing is listed there yet, tell us what you need and we will look for it.</p>
          </div>
          <ul className="border-t border-line lg:col-span-8 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:border-t-0">
            {[...AREAS, ...others].map((area) => {
              const { to, count: n, noun } = browse.area(area);
              return (
                <li key={area} className="border-b border-line lg:first:border-t lg:[&:nth-child(2)]:border-t">
                  <Link to={n ? to : `/contact?area=${encodeURIComponent(area)}`} className={cn("group flex min-h-[64px] items-center justify-between gap-4", ring)}>
                    <span className="whitespace-nowrap font-display text-[24px] font-medium leading-8 transition-transform duration-300 sm:text-[26px] group-hover:translate-x-2 group-hover:text-burgundy">{area}</span>
                    <span className={cn("text-right text-[14px]", n ? "font-semibold text-ink" : "text-balance text-muted")}>{!browse.ready ? "" : n ? `${n} ${noun}` : "Post your requirement"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Showcase() {
  const { data } = useCatalogue();
  const browse = useBrowse();
  // The most valuable property staff have featured, or else the most valuable project
  const featured = useListings("featured=true&sort=price_desc&limit=1", browse.hasListings).data?.items[0];
  const project = data?.items.filter((p) => p.propertyType !== "PLOT").sort((a, b) => b.minPricePaise - a.minPricePaise)[0];
  if (!browse.ready || (!featured && !project)) return null;
  const pick = featured
    ? { name: featured.title, to: listingUrl(featured), facts: [["Location", featured.location?.name], ["Home", specs(featured).join(", ")], ["Price", priceText(featured)]] }
    : { name: project!.name, to: `/projects/${project!.slug}`, facts: [["Location", project!.location.name], ["Homes", project!.configurations], ["Price", `From ${formatPriceInr(project!.minPricePaise)}`]] };
  return (
    <section className="bg-burgundy text-white" aria-labelledby="showcase">
      <div className="lg:grid lg:grid-cols-12">
        <div className="relative aspect-[4/3] overflow-hidden lg:col-span-8 lg:aspect-auto lg:h-[760px]">
          {featured ? (
            <ListingPhoto src={featured.images[0]} alt={featured.title} sizes="(min-width: 1024px) 67vw, 100vw" className="h-full w-full" />
          ) : (
            <>
              <ProjectPicture name={project!.name} image={project!.images[0]} theme={project!.heroTheme} sizes="(min-width: 1024px) 67vw, 100vw" className="h-full w-full" />
              <SampleNote project={project!} />
            </>
          )}
        </div>
        <div className="flex flex-col justify-between gap-14 px-4 py-14 sm:px-8 lg:col-span-4 lg:py-20 lg:pl-12 lg:pr-[max(2rem,calc((100vw-1440px)/2+2rem))]">
          <h2 id="showcase" className="text-balance font-display text-[38px] font-medium leading-[42px] tracking-[-0.015em] lg:text-[44px] lg:leading-[48px]">
            Where Architecture Meets Exceptional Living.
          </h2>
          <Reveal>
            <h3 className="font-display text-[30px] font-medium leading-9 text-gold">{pick.name}</h3>
            <dl className="mt-5 border-t border-night-line text-[15px]">
              {pick.facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b border-night-line py-3.5">
                  <dt className="text-beige/80">{k}</dt>
                  <dd className="text-right font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <Link to={pick.to} className="mt-8 inline-flex h-[52px] items-center bg-gold px-6 text-[15px] font-semibold text-ink transition-colors hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Explore Property
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const SERVICES = [
  ["Trusted Property Advisory", "Straight answers about an area, a price and what the paperwork should show, before you commit."],
  ["Curated Property Opportunities", "A short list that fits your brief, instead of everything on the market."],
  ["Personalised Property Assistance", "Tell us your requirement once, then reach us by phone, WhatsApp or email."],
  ["Site Visit Coordination", "We arrange the date with the owner or builder and confirm it with you."],
  ["Home Loan Assistance", "Help with preparing the documents a bank will ask for."],
  ["Property Registration Guidance", "We explain each step from agreement to registration, and what to bring."],
] as const;

function WhyUs() {
  return (
    <section className={cn(wrap, "grid gap-12 pt-28 lg:grid-cols-12 lg:pt-40")} aria-labelledby="why">
      <div className="lg:col-span-5">
        <h2 id="why" className={cn(h2, "lg:sticky lg:top-32")}>
          Your Property Journey, Guided by Expertise.
        </h2>
      </div>
      <dl className="lg:col-span-7">
        {SERVICES.map(([title, text]) => (
          <Reveal key={title} className="grid gap-2 border-t border-line py-7 sm:grid-cols-2 sm:gap-10">
            <dt className="font-display text-[26px] font-medium leading-8">{title}</dt>
            <dd className="text-[16px] leading-7 text-muted">{text}</dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

interface Tile {
  label: string;
  type: string;
  image: string;
}
const RESIDENTIAL: Tile[] = [
  { label: "Luxury Villas", type: "VILLA", image: "courtyard" },
  { label: "Apartments", type: "APARTMENT", image: "orchard" },
  { label: "Open Plots", type: "PLOT", image: "greenfield" },
  { label: "Independent Houses", type: "INDEPENDENT_HOUSE", image: "sunrise" },
];
const COMMERCIAL = ["Office Spaces", "Retail Spaces"];

/** Results when there are some, otherwise the enquiry form. */
function useTypeLink() {
  const browse = useBrowse();
  return (type: string, label: string) => {
    const { to, count } = browse.type(type);
    const has = !browse.ready || count > 0;
    return { to: has ? to : `/contact?type=${encodeURIComponent(label)}`, note: has ? "" : "Post your requirement" };
  };
}

function CategoryTile({ tile, className }: { tile: Tile; className?: string }) {
  const { to, note } = useTypeLink()(tile.type, tile.label);
  return (
    <Link to={to} className={cn("group relative block h-[260px] overflow-hidden bg-night text-white lg:h-[380px]", ring, className)}>
      <ProjectPicture name="" image={`/images/projects/${tile.image}.jpg`} theme="lakeview" sizes="(min-width: 1024px) 50vw, 100vw" className="h-full w-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]" />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(42,13,21,0)_45%,rgba(42,13,21,0.85)_100%)]" aria-hidden="true" />
      <span className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4">
        <span>
          <span className="block font-display text-[28px] font-medium leading-9">{tile.label}</span>
          {note && <span className="block text-[14px]">{note}</span>}
        </span>
        <ArrowUpRight className="mb-1.5 h-5 w-5 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </Link>
  );
}

function Categories() {
  const typeLink = useTypeLink();
  return (
    <section className={cn(wrap, "pt-28 lg:pt-40")} aria-labelledby="categories">
      <h2 id="categories" className={h2}>
        Find the right kind of property
      </h2>
      <h3 className="mt-10 text-[17px] font-semibold">Residential</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {RESIDENTIAL.map((t, i) => (
          <CategoryTile key={t.label} tile={t} className={i === 0 || i === 3 ? "lg:col-span-7" : "lg:col-span-5"} />
        ))}
      </div>
      <h3 className="mt-12 text-[17px] font-semibold">Commercial</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {COMMERCIAL.map((label) => {
          const { to, note } = typeLink("COMMERCIAL", label);
          return (
            <Link key={label} to={to} className={cn("group flex min-h-[150px] items-end justify-between gap-4 bg-burgundy p-5 text-white transition-colors hover:bg-burgundy-soft", ring)}>
              <span>
                <span className="block font-display text-[28px] font-medium leading-9">{label}</span>
                {note && <span className="block text-[14px] text-beige">{note}</span>}
              </span>
              <ArrowUpRight className="mb-1.5 h-5 w-5 text-gold transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

const STEPS = [
  ["Discover", "Search by area, type and budget, or tell us what you have in mind."],
  ["Shortlist", "Look closely at the details and keep the few that fit."],
  ["Connect", "Speak to an advisor about price, papers and availability."],
  ["Visit", "See the property in person on a day that suits you."],
  ["Finalise", "Agree the terms, with guidance through loan and registration."],
] as const;

function Steps() {
  return (
    <section aria-labelledby="steps">
      <div className={cn(wrap, "py-28 lg:py-40")}>
        <h2 id="steps" className={h2}>
          How it works
        </h2>
        <ol className="mt-12 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t border-gold-dark/50 pb-10 pt-5">
              <Reveal delay={i * 80}>
                <span className="font-display text-[22px] tabular-nums text-gold-dark">0{i + 1}</span>
                <h3 className="mt-6 font-display text-[28px] font-medium leading-8">{title}</h3>
                <p className="mt-2 max-w-[34ch] text-[15px] leading-6 text-muted">{text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Closing() {
  const browse = useBrowse();
  return (
    <section className="relative flex min-h-[560px] items-end overflow-hidden bg-night text-white lg:min-h-[640px]" aria-labelledby="closing">
      <div className="absolute inset-0">
        <ProjectPicture name="" image="/images/projects/cedar.jpg" theme="lakeview" sizes="100vw" className="h-full w-full" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(42,13,21,0.25)_0%,rgba(42,13,21,0.9)_85%)]" />
      <div className={cn(wrap, "relative w-full pb-16 pt-32")}>
        <h2 id="closing" className="max-w-[18ch] text-balance font-display text-[42px] font-medium leading-[46px] tracking-[-0.015em] sm:text-[64px] sm:leading-[66px]">
          Ready to Find Your Next Property in Hyderabad?
        </h2>
        <div className="mt-6 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-md text-[17px] leading-7 text-white/90">Let our property experts help you discover the right opportunity.</p>
          <div className="flex flex-wrap gap-3 text-[15px] font-semibold">
            <Link to={browse.hasListings ? "/properties" : "/projects"} className="inline-flex h-[52px] items-center bg-gold px-6 text-ink transition-colors hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Explore Properties
            </Link>
            <Link to="/contact" className="inline-flex h-[52px] items-center border border-white/70 px-6 transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
              Talk to an Expert
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Everything below the search panel. It loads separately, so the first screen appears sooner. */
export default function HomeSections() {
  return (
    <>
      <Featured />
      <Locations />
      <Showcase />
      <WhyUs />
      <Categories />
      <Steps />
      <Closing />
    </>
  );
}
