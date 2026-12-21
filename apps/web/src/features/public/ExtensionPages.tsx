import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { CalendarCheck, ExternalLink, MapPin, ShieldCheck } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { Badge, Button, Card, ErrorState, PropertyIllustration, Skeleton, type HeroTheme } from "@tara/ui";
import { EnquiryForm } from "../../components/EnquiryForm.js";
import { SeoHead } from "../../components/SeoHead.js";
import { apiFetch } from "../../lib/api.js";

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
          minPricePaise: number;
          maxPricePaise: number;
          configurations: string;
          heroTheme: HeroTheme;
        } | null;
      }>(`/api/public/landing-pages/${slug}`),
    enabled: Boolean(slug),
  });

  if (isLoading) return <div className="mx-auto max-w-[1140px] p-8"><Skeleton className="h-96" /></div>;
  if (error || !data?.project) {
    return (
      <div className="mx-auto max-w-[1140px] p-8">
        <ErrorState title="Landing page not found" message="This campaign page is inactive or removed." onRetry={() => refetch()} />
      </div>
    );
  }

  const { page, project } = data;
  return (
    <div className="mx-auto max-w-[1140px] px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <SeoHead title={page.title} description={page.subtitle || `${project.name} in ${project.location.name}`} />
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-5">
          <Badge tone="teal">Tracking ID: {page.trackingId}</Badge>
          <h1 className="font-display text-[32px] leading-[40px] font-semibold text-[#101014]">{page.title}</h1>
          {page.subtitle && <p className="text-[16px] text-[#3D3D47]">{page.subtitle}</p>}
          <div className="overflow-hidden rounded-[14px] border border-[#D0D1DB] aspect-[16/10]">
            <PropertyIllustration theme={project.heroTheme} />
          </div>
          {page.videoUrl && (
            <a
              href={page.videoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-[14px] font-bold text-[#4169E1] hover:underline"
            >
              Watch project walkthrough video <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <Card className="space-y-3">
            <p className="font-bold text-[#101014]">{project.name} — {project.location.name}</p>
            <p className="text-[14px] text-[#3D3D47]">{project.configurations} • {formatPriceInr(project.minPricePaise)} – {formatPriceInr(project.maxPricePaise)}</p>
            {project.approvalVerified && project.approvals ? (
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#0F4C45]">
                <ShieldCheck className="h-4 w-4" /> {project.approvals}
              </p>
            ) : (
              <p className="text-[13px] text-[#52635F]">Approval verification date pending admin review.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {project.amenities.map((a) => <Badge key={a} tone="neutral">{a}</Badge>)}
            </div>
          </Card>
        </div>
        <div className="lg:col-span-5">
          <Card>
            <EnquiryForm projectId={project.id} source="LANDING_PAGE" />
          </Card>
        </div>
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

  if (isLoading) return <div className="mx-auto max-w-[900px] p-8"><Skeleton className="h-72" /></div>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-[900px] p-8">
        <ErrorState title="Share link expired or revoked" message="Ask the sender for an updated family shortlist link." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-6 space-y-6">
      <SeoHead title={`Shared Shortlist — ${data.label}`} />
      <Card className="space-y-2 border-[#4169E1]/30">
        <Badge tone="teal">PII-free Family Shortlist</Badge>
        <h1 className="font-display text-[28px] font-semibold text-[#101014]">{data.label}</h1>
        <p className="text-[13px] text-[#3D3D47]">
          No personal contact data is included in this shared view.
          {data.expiresAt ? ` Expires ${new Date(data.expiresAt).toLocaleDateString("en-IN")}.` : ""}
        </p>
      </Card>
      {data.project && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[20px] font-bold text-[#101014]">{data.project.name}</h2>
              <p className="text-[14px] text-[#3D3D47]">{data.project.location} • {data.project.address}</p>
            </div>
            <Link to={`/projects/${data.project.slug}`}>
              <Button variant="secondary" size="sm">View full project</Button>
            </Link>
          </div>
          <p className="text-[15px] font-bold text-[#101014]">
            {formatPriceInr(data.project.minPricePaise)} – {formatPriceInr(data.project.maxPricePaise)}
          </p>
          {data.project.approvalVerified && data.project.approvals && (
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#0F4C45]">
              <ShieldCheck className="h-4 w-4" /> {data.project.approvals}
            </p>
          )}
        </Card>
      )}
      {data.units.length > 0 && (
        <Card className="space-y-3">
          <h3 className="text-[16px] font-bold text-[#101014]">Shortlisted Units</h3>
          <div className="divide-y divide-[#D0D1DB]">
            {data.units.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-bold text-[#101014]">Unit {u.number} • {u.config}</p>
                  <p className="text-[12px] text-[#3D3D47]">{u.areaSqft} sq ft • {u.facing || "—"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#101014]">{formatPriceInr(u.pricePaise)}</span>
                  <Badge tone={u.status === "AVAILABLE" ? "teal" : "neutral"}>{u.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= VISIT PASS (/visit-pass/:visitId) ================= */
export function VisitPassPage() {
  const { visitId } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["visit-pass", visitId],
    queryFn: () =>
      apiFetch<{
        id: string;
        status: string;
        slotAt: string;
        project: {
          name: string;
          slug: string;
          address: string;
          location: string;
          mapUrl: string | null;
          latitude: number | null;
          longitude: number | null;
        };
        coordinator: { name: string } | null;
      }>(`/api/public/visit-pass/${visitId}`),
    enabled: Boolean(visitId),
  });

  if (isLoading) return <div className="mx-auto max-w-[640px] p-8"><Skeleton className="h-64" /></div>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-[640px] p-8">
        <ErrorState title="Visit pass not found" message="Check your confirmation link or contact our team." />
      </div>
    );
  }

  const mapsHref =
    data.project.mapUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${data.project.name} ${data.project.address}`)}`;

  return (
    <div className="mx-auto max-w-[640px] px-4 py-10">
      <SeoHead title={`Visit Pass — ${data.project.name}`} />
      <Card className="space-y-5">
        <div className="flex items-center justify-between">
          <Badge tone="teal">{data.status}</Badge>
          <span className="font-mono text-[12px] text-[#3D3D47]">Pass #{data.id.slice(-8).toUpperCase()}</span>
        </div>
        <div>
          <h1 className="font-display text-[28px] font-semibold text-[#101014]">{data.project.name}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-[14px] text-[#3D3D47]">
            <MapPin className="h-4 w-4 text-[#4169E1]" /> {data.project.address}
          </p>
        </div>
        <div className="rounded-[12px] bg-[#F4F5F7] p-4 flex items-center gap-3">
          <CalendarCheck className="h-6 w-6 text-[#4169E1]" />
          <div>
            <p className="text-[12px] font-semibold text-[#3D3D47]">Scheduled Slot (IST)</p>
            <p className="text-[16px] font-bold text-[#101014]">
              {new Date(data.slotAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
            </p>
          </div>
        </div>
        {data.coordinator && (
          <p className="text-[14px] text-[#3D3D47]">
            Coordinator: <strong className="text-[#101014]">{data.coordinator.name}</strong>
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <a href={mapsHref} target="_blank" rel="noreferrer">
            <Button leftIcon={<MapPin className="h-4 w-4" />}>Open Map Directions</Button>
          </a>
          <Link to="/contact">
            <Button variant="secondary">Request Reschedule</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
