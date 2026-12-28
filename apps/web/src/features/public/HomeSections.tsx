import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@tara/ui";
import { ProjectPicture } from "../../components/ProjectPicture.js";
import { Reveal } from "../../components/Reveal.js";
import { useBrowse } from "../../lib/catalogue.js";
import { BuilderWall } from "./BuilderWall.js";

const wrap = "mx-auto max-w-[1440px] px-4 sm:px-8";
const h2 = "text-balance font-display text-[38px] font-medium leading-[42px] tracking-[-0.015em] sm:text-[52px] sm:leading-[54px]";
const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-ivory";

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
                  <Link to={n ? to : `/post-your-requirement?area=${encodeURIComponent(area)}`} className={cn("group flex min-h-[64px] items-center justify-between gap-4", ring)}>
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
  return (type: string) => {
    const { to, count } = browse.type(type);
    const has = !browse.ready || count > 0;
    return { to: has ? to : `/post-your-requirement?type=${type}`, note: has ? "" : "Post your requirement" };
  };
}

function CategoryTile({ tile, className }: { tile: Tile; className?: string }) {
  const { to, note } = useTypeLink()(tile.type);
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
          const { to, note } = typeLink("COMMERCIAL");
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
      <BuilderWall />
      <Locations />
      <WhyUs />
      <Categories />
      <Steps />
      <Closing />
    </>
  );
}
