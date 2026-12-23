import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { BUSINESS, whatsappUrl } from "@tara/shared";
import { cn, ErrorState, Skeleton } from "@tara/ui";
import { Breadcrumb } from "../../components/Breadcrumb.js";
import { Dock } from "../../components/Dock.js";
import { Gallery } from "../../components/Gallery.js";
import { CompareButton, ListingBadges, ListingCard, SaveButton } from "../../components/ListingCard.js";
import { ListingEnquiry } from "../../components/ListingEnquiry.js";
import { ProjectVideo } from "../../components/ProjectPicture.js";
import { SeoHead } from "../../components/SeoHead.js";
import { useSaved } from "../../context/SavedContext.js";
import { ApiClientError, apiFetch, mediaUrl } from "../../lib/api.js";
import { areaText, label, priceText, TYPE_NAMES, useListings, wholePrice, type Listing } from "../../lib/listings.js";

const wrap = "mx-auto max-w-[1440px] px-4 sm:px-8";
const h2 = "font-display text-[34px] font-medium leading-10 tracking-[-0.01em]";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className={h2}>{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Facts({ listing: l }: { listing: Listing }) {
  const rows = [
    ["Reference", l.referenceId],
    ["Property type", label(l.propertyType)],
    ["Available for", l.purpose === "RENT" ? "Rent" : "Sale"],
    ["Area", areaText(l)],
    ["Bedrooms", l.bedrooms],
    ["Bathrooms", l.bathrooms],
    ["Status", l.possession && label(l.possession)],
    ["Furnishing", l.furnishing && label(l.furnishing)],
    ["Facing", l.facing && label(l.facing)],
    ["Location", l.location && `${l.location.name}, ${l.location.city}`],
  ].filter(([, value]) => value);
  return (
    <dl className="grid gap-x-12 sm:grid-cols-2">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-6 border-b border-line py-3 text-[16px]">
          <dt className="text-muted">{name}</dt>
          <dd className="text-right font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Similar({ listing }: { listing: Listing }) {
  const { data } = useListings(`propertyType=${listing.propertyType}&purpose=${listing.purpose}&limit=4`);
  const items = data?.items.filter((l) => l.id !== listing.id && l.propertyType === listing.propertyType).slice(0, 3) ?? [];
  if (!items.length) return null;
  return (
    <section className={cn(wrap, "pt-20")} aria-labelledby="similar">
      <h2 id="similar" className={h2}>
        Similar properties
      </h2>
      <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((l) => (
          <ListingCard key={l.id} listing={l} />
        ))}
      </div>
    </section>
  );
}

export function PropertyPage() {
  const { slug = "" } = useParams();
  const { compare } = useSaved();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["listing", slug],
    queryFn: () => apiFetch<{ listing: Listing }>(`/api/listings/${encodeURIComponent(slug)}`),
    retry: (count, err) => count < 1 && !(err instanceof ApiClientError && err.status === 404),
  });

  if (isLoading) {
    return (
      <div className={cn(wrap, "pt-10")} aria-label="Loading property">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="mt-8 h-[420px] w-full" />
      </div>
    );
  }
  if (!data) {
    const gone = error instanceof ApiClientError && error.status === 404;
    return (
      <div className={cn(wrap, "py-20")}>
        <SeoHead title={gone ? "Property not available" : "Property"} />
        {gone ? (
          <>
            <h1 className="font-display text-[42px] font-medium leading-[46px]">This property is not available</h1>
            <p className="mt-4 max-w-md text-[17px] leading-7 text-muted">It may have been sold or withdrawn. There may be something similar still listed.</p>
            <Link to="/properties" className="mt-8 inline-flex h-[52px] items-center bg-burgundy px-6 text-[15px] font-semibold text-white hover:bg-burgundy-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
              See all properties
            </Link>
          </>
        ) : (
          <ErrorState message="Could not load this property." onRetry={() => refetch()} />
        )}
      </div>
    );
  }

  const l = data.listing;
  const whole = wholePrice(l);
  const place = [l.address, l.location?.name, l.location?.city].filter((p, i, all) => p && all.indexOf(p) === i).join(", ");
  const whatsapp = whatsappUrl(`Hello, I am interested in ${l.title} (${l.referenceId}). ${window.location.origin}/properties/${l.slug}`);
  const located = l.latitude !== null && l.longitude !== null;

  return (
    <article>
      <SeoHead
        title={l.location ? `${l.title}, ${l.location.name}` : l.title}
        description={`${[priceText(l), areaText(l), place].filter(Boolean).join(". ")}. Reference ${l.referenceId}.`}
      />
      <div className={cn(wrap, "pt-6 lg:pt-8")}>
        <Breadcrumb trail={[{ to: "/", label: "Home" }, { to: "/properties", label: "Properties" }, { to: `/properties?propertyType=${l.propertyType}`, label: TYPE_NAMES[l.propertyType] ?? "Properties of this type" }, { label: l.referenceId }]} />
        <div className="mt-5 grid gap-6 pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <ListingBadges listing={l} plain className="mb-4" />
            <h1 className="max-w-[22ch] text-balance font-display text-[40px] font-medium leading-[44px] tracking-[-0.015em] sm:text-[56px] sm:leading-[60px]">{l.title}</h1>
            {place && <p className="mt-3 text-[17px] text-muted">{place}</p>}
          </div>
          <div className="lg:text-right">
            <p className="font-display text-[34px] font-semibold leading-10 tabular-nums">{priceText(l)}</p>
            {whole && <p className="text-[15px] text-muted">{whole}</p>}
            <div className="-ml-2 mt-2 flex flex-wrap gap-x-2 whitespace-nowrap text-[15px] lg:-mr-2 lg:ml-0 lg:justify-end">
              <SaveButton listing={l} withText className="px-2 hover:text-burgundy" />
              <CompareButton listing={l} className="px-2 hover:text-burgundy" />
              {compare.length > 1 && (
                <Link to="/compare" className="inline-flex h-11 items-center px-2 font-semibold text-burgundy underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                  Open comparison ({compare.length})
                </Link>
              )}
            </div>
          </div>
        </div>
        <Gallery key={l.id} images={l.images} title={l.title} />
      </div>

      <div className={cn(wrap, "mt-10 lg:grid lg:grid-cols-[1fr_380px] lg:gap-16")}>
        <div className="min-w-0">
          {l.description && (
            <section className="pb-10">
              <h2 className={h2}>About this property</h2>
              <p className="mt-5 max-w-[68ch] whitespace-pre-line text-[17px] leading-8">{l.description}</p>
            </section>
          )}
          <Section title="Details">
            <Facts listing={l} />
          </Section>
          {l.amenities.length > 0 && (
            <Section title="Amenities">
              <ul className="gap-x-12 text-[16px] sm:columns-2">
                {l.amenities.map((a) => (
                  <li key={a} className="break-inside-avoid border-b border-line py-2.5">
                    {a}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {l.floorPlans.length > 0 && (
            <Section title="Floor plans">
              <ul className="grid gap-4 sm:grid-cols-2">
                {l.floorPlans.map((url, i) => (
                  <li key={url}>
                    <a href={mediaUrl(url)} target="_blank" rel="noopener noreferrer" className="block border border-line bg-white p-3 text-[15px] font-semibold text-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                      {!/\.pdf$/i.test(url) && <img src={mediaUrl(url)} alt="" loading="lazy" className="mb-3 h-64 w-full object-contain" />}
                      Open floor plan {i + 1}
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {l.videoUrl && (
            <Section title="Video">
              <ProjectVideo url={l.videoUrl} title={`Video of ${l.title}`} />
            </Section>
          )}
          {located && (
            <Section title="Location">
              <iframe
                title={`Map showing ${l.title}`}
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${l.longitude! - 0.012},${l.latitude! - 0.008},${l.longitude! + 0.012},${l.latitude! + 0.008}&marker=${l.latitude},${l.longitude}`}
                className="h-[360px] w-full border border-line"
              />
              <a href={`https://www.google.com/maps/search/?api=1&query=${l.latitude},${l.longitude}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold text-burgundy underline underline-offset-4">
                Open in Google Maps
              </a>
            </Section>
          )}
        </div>

        <aside id="enquire" tabIndex={-1} aria-label="Enquire" className="scroll-mt-24 border-t-2 border-gold bg-white p-5 outline-none sm:p-7 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto">
          <ListingEnquiry key={l.id} listing={l} />
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 text-[15px] font-semibold">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center gap-2 border border-burgundy text-burgundy hover:bg-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
              <MessageCircle className="h-5 w-5" aria-hidden="true" /> WhatsApp
            </a>
            <a href={`tel:${BUSINESS.phoneE164}`} className="inline-flex h-12 items-center justify-center border border-line hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
              Call us
            </a>
          </div>
        </aside>
      </div>
      <Similar listing={l} />

      <Dock label="Contact" className="lg:hidden">
        <div className="grid grid-cols-2 gap-3 px-4 py-3 text-[15px] font-semibold">
          <a href="#enquire" className="inline-flex h-12 items-center justify-center bg-burgundy text-white">
            Enquire
          </a>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center gap-2 border border-burgundy text-burgundy">
            <MessageCircle className="h-5 w-5" aria-hidden="true" /> WhatsApp
          </a>
        </div>
      </Dock>
    </article>
  );
}
