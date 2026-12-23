import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { formatPriceInr, whatsappUrl } from "@tara/shared";
import { cn, ErrorState, Skeleton, type HeroTheme } from "@tara/ui";
import { EnquiryForm } from "../../components/EnquiryForm.js";
import { h1, h2, lineButton, wrap } from "../../components/Page.js";
import { SeoHead } from "../../components/SeoHead.js";
import { ProjectPicture, ProjectVideo } from "../../components/ProjectPicture.js";
import { apiFetch, mediaUrl } from "../../lib/api.js";
import { photoSet } from "../../lib/photos.js";

const priceRange = (p: { minPricePaise: number; maxPricePaise: number }) =>
  p.minPricePaise === p.maxPricePaise ? formatPriceInr(p.minPricePaise) : `${formatPriceInr(p.minPricePaise)} to ${formatPriceInr(p.maxPricePaise)}`;
const UNIT_STATUS: Record<string, string> = { AVAILABLE: "Available", HOLD: "On hold", BOOKED: "Booked", SOLD: "Sold" };

function Facts({ rows }: { rows: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="border-t border-line text-[16px]">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-6 border-b border-line py-3.5">
          <dt className="text-muted">{name}</dt>
          <dd className="text-right font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Approvals({ text }: { text: string }) {
  return (
    <p className="mt-4 flex items-start gap-2 text-[15px] font-medium text-burgundy">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> {text}
    </p>
  );
}

/* ================= TRACKED CAMPAIGN LANDING PAGE (/lp/:slug) ================= */
export function CampaignLandingPage() {
  const { slug } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["landing-page", slug],
    queryFn: () =>
      apiFetch<{
        page: {
          id: string;
          slug: string;
          trackingId: string;
          title: string;
          subtitle: string | null;
          videoUrl: string | null;
          images: string[];
          whatsappEnabled: boolean;
        };
        project: {
          id: string;
          slug: string;
          name: string;
          location: { name: string };
          address: string;
          approvals: string;
          approvalVerified: boolean;
          approvalVerifiedAt: string | null;
          amenities: string[];
          images: string[];
          minPricePaise: number;
          maxPricePaise: number;
          configurations: string;
          heroTheme: HeroTheme;
        } | null;
      }>(`/api/public/landing-pages/${slug}`),
    enabled: Boolean(slug),
  });

  if (isLoading) return <div className={cn(wrap, "pt-10")}><Skeleton className="h-[60vh]" /></div>;
  if (error || !data?.project) {
    return (
      <div className={cn(wrap, "pt-14")}>
        <ErrorState title="This offer has ended" message="The page is no longer active. You can still see what is available on our website." onRetry={() => refetch()} />
      </div>
    );
  }

  const { page, project } = data;
  const images = page.images.length > 0 ? page.images : project.images;
  return (
    <div className={cn(wrap, "grid gap-12 pt-10 lg:grid-cols-12 lg:pt-14")}>
      <SeoHead title={page.title} description={page.subtitle || `${project.name} in ${project.location.name}`} />
      <div className="min-w-0 lg:col-span-7">
        <h1 className={h1}>{page.title}</h1>
        {page.subtitle && <p className="mt-5 max-w-xl text-[18px] leading-8 text-muted">{page.subtitle}</p>}
        <figure className="mt-8">
          <div className="aspect-[4/3] overflow-hidden bg-beige sm:aspect-[16/10]">
            <ProjectPicture name={project.name} image={images[0]} theme={project.heroTheme} sizes="(min-width: 1024px) 58vw, 100vw" eager />
          </div>
          {!images.length && <figcaption className="mt-2 text-[13px] text-muted">Illustrative photo</figcaption>}
        </figure>
        {images.length > 1 && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.slice(1, 7).map((url) => (
              <img key={url} src={mediaUrl(url)} srcSet={photoSet(url)?.main} sizes="(min-width: 1024px) 20vw, 50vw" alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
            ))}
          </div>
        )}
        {page.videoUrl && <div className="mt-6"><ProjectVideo url={page.videoUrl} title={`${project.name} video`} /></div>}
        <section className="mt-12" aria-labelledby="lp-project">
          <h2 id="lp-project" className={cn(h2, "mb-5")}>{project.name}</h2>
          <Facts rows={[["Location", project.location.name], ["Homes", project.configurations], ["Price", priceRange(project)]]} />
          {project.approvalVerified && project.approvals && <Approvals text={project.approvals} />}
          {project.amenities.length > 0 && (
            <>
              <h3 className="mt-8 text-[18px] font-semibold">Amenities</h3>
              <ul className="mt-3 columns-2 gap-8 text-[16px] leading-8 text-muted sm:columns-3">
                {project.amenities.map((a) => <li key={a} className="break-inside-avoid">{a}</li>)}
              </ul>
            </>
          )}
        </section>
      </div>
      <div className="lg:col-span-5">
        <section className="border border-line bg-white p-5 sm:p-8 lg:sticky lg:top-[100px]" aria-labelledby="lp-form">
          <h2 id="lp-form" className="mb-5 font-display text-[30px] font-medium leading-9">See it for yourself</h2>
          <EnquiryForm compact projectId={project.id} projectName={project.name} defaultLocation={project.location.name} source="LANDING_PAGE" landingPageId={page.id} />
          {page.whatsappEnabled && (
            <a href={whatsappUrl(`Hello, I would like to know more about ${project.name}.`)} target="_blank" rel="noopener noreferrer" className={cn(lineButton, "mt-3 w-full")}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" /> Ask on WhatsApp
            </a>
          )}
        </section>
      </div>
    </div>
  );
}

/* ================= REVOCABLE PII-FREE FAMILY SHARE LINK (/share/:token) ================= */
export function FamilySharePage() {
  const { token } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["family-share", token],
    queryFn: () =>
      apiFetch<{
        label: string;
        expiresAt: string | null;
        project: {
          name: string;
          slug: string;
          location: string;
          address: string;
          configurations: string;
          approvals: string;
          approvalVerified: boolean;
          approvalVerifiedAt: string | null;
          minPricePaise: number;
          maxPricePaise: number;
          amenities: string[];
        } | null;
        units: Array<{
          id: string;
          number: string;
          config: string;
          areaSqft: number;
          pricePaise: number;
          facing: string | null;
          status: string;
        }>;
      }>(`/api/public/share/${token}`),
    enabled: Boolean(token),
  });

  if (isLoading) return <div className="mx-auto max-w-[900px] px-4 pt-14 sm:px-8"><Skeleton className="h-72" /></div>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-[900px] px-4 pt-14 sm:px-8">
        <ErrorState title="This link no longer works" message="It has expired or was withdrawn. Ask the person who sent it for a new one." />
      </div>
    );
  }

  const { project } = data;
  return (
    <div className="mx-auto max-w-[900px] px-4 pt-10 sm:px-8 lg:pt-14">
      <SeoHead title={data.label} />
      <h1 className={h1}>{data.label}</h1>
      <p className="mt-4 text-[17px] leading-7 text-muted">
        A shortlist to look at together. It shows no personal details.
        {data.expiresAt ? ` The link works until ${new Date(data.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}.` : ""}
      </p>
      {project && (
        <section className="mt-12" aria-labelledby="shared-project">
          <h2 id="shared-project" className={h2}>{project.name}</h2>
          <p className="mb-6 mt-2 text-[16px] text-muted">{project.address.includes(project.location) ? project.address : [project.address, project.location].filter(Boolean).join(", ")}</p>
          <Facts rows={[["Homes", project.configurations], ["Price", priceRange(project)]]} />
          {project.approvalVerified && project.approvals && <Approvals text={project.approvals} />}
          <Link to={`/projects/${project.slug}`} className={cn(lineButton, "mt-6")}>
            See the project
          </Link>
        </section>
      )}
      {data.units.length > 0 && (
        <section className="mt-14" aria-labelledby="shared-units">
          <h2 id="shared-units" className="font-display text-[30px] font-medium leading-9">Homes on this list</h2>
          <ul className="mt-5 border-t border-line">
            {data.units.map((u) => (
              <li key={u.id} className="flex items-baseline justify-between gap-6 border-b border-line py-4">
                <div>
                  <p className="text-[17px] font-semibold">{u.config}, unit {u.number}</p>
                  <p className="text-[15px] text-muted">{[`${u.areaSqft.toLocaleString("en-IN")} sq ft`, u.facing && `${u.facing} facing`].filter(Boolean).join(", ")}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[17px] font-semibold tabular-nums">{formatPriceInr(u.pricePaise)}</p>
                  <p className={cn("text-[14px]", u.status === "AVAILABLE" ? "font-semibold text-burgundy" : "text-muted")}>{UNIT_STATUS[u.status] ?? "Not available"}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
