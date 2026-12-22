import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Download, MapPin, Share2, ShieldCheck } from "lucide-react";
import { calculateEmiInr, formatPriceInr } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  Dialog,
  ErrorState,
  Input,
  Skeleton,
  Table,
  type HeroTheme,
} from "@tara/ui";
import { EnquiryForm } from "../../components/EnquiryForm.js";
import { SeoHead } from "../../components/SeoHead.js";
import { ProjectPicture, ProjectVideo } from "../../components/ProjectPicture.js";
import { apiFetch, mediaUrl } from "../../lib/api.js";

interface ProjectDetail {
  id: string;
  slug: string;
  name: string;
  location: { name: string; city: string };
  address: string;
  propertyType: string;
  status: string;
  approvals: string;
  description: string;
  images: string[];
  videos: string[];
  floorPlans: string[];
  connectivity: string[];
  brochureUrl: string | null;
  mapUrl: string | null;
  developer: string | null;
  totalAreaText: string | null;
  highlights: string[];
  amenities: string[];
  minPricePaise: number;
  maxPricePaise: number;
  minAreaSqft: number;
  maxAreaSqft: number;
  configurations: string;
  heroTheme: HeroTheme;
  units: Array<{
    id: string;
    number: string;
    config: string;
    floor: number | null;
    areaSqft: number;
    pricePaise: number;
    facing: string | null;
    status: string;
  }>;
}

export function ProjectDetailPage() {
  const { slug } = useParams();
  const [visitOpen, setVisitOpen] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [holdUnit, setHoldUnit] = useState<ProjectDetail["units"][number] | null>(null);
  const [holdName, setHoldName] = useState("");
  const [holdPhone, setHoldPhone] = useState("");
  const [holdNotice, setHoldNotice] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  function toggleCompare(unitId: string) {
    setCompareIds((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : prev.length < 3 ? [...prev, unitId] : prev
    );
  }

  async function submitHold(e: React.FormEvent, projectId: string) {
    e.preventDefault();
    if (!holdUnit) return;
    try {
      await apiFetch("/api/public/holds", {
        method: "POST",
        body: JSON.stringify({
          unitId: holdUnit.id,
          projectId,
          requesterName: holdName.trim(),
          requesterPhone: holdPhone.trim(),
        }),
      });
      setHoldNotice(`Hold request submitted for Unit ${holdUnit.number}. Staff approval will reserve it automatically.`);
      setHoldUnit(null);
      setHoldName("");
      setHoldPhone("");
    } catch (err) {
      setHoldNotice(err instanceof Error ? err.message : "Could not request hold.");
    }
  }

  async function createFamilyShare(projectId: string, projectName: string) {
    try {
      const res = await apiFetch<{ sharePath: string }>("/api/share-links", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          unitIds: compareIds,
          label: `${projectName} Shortlist`,
          expiresDays: 7,
        }),
      });
      setShareUrl(`${window.location.origin}${res.sharePath}`);
    } catch (err) {
      setHoldNotice(err instanceof Error ? err.message : "Could not generate share link.");
    }
  }

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["project-detail", slug],
    queryFn: () => apiFetch<{ project: ProjectDetail }>(`/api/projects/${slug}`),
    enabled: Boolean(slug),
  });

  function downloadFactSheet(project: ProjectDetail) {
    const content = [
      `TARA HOMES — PROJECT FACT SHEET`,
      `Project: ${project.name}`,
      `Location: ${project.location.name}, ${project.location.city}`,
      `Address: ${project.address}`,
      ...(project.approvals ? [`Approvals: ${project.approvals}`] : []),
      `Configurations: ${project.configurations} (${project.minAreaSqft}–${project.maxAreaSqft} sq ft)`,
      `Price range: ${formatPriceInr(project.minPricePaise)} – ${formatPriceInr(project.maxPricePaise)}`,
      ``,
      `Highlights:`,
      ...project.highlights.map((h) => `- ${h}`),
      ``,
      `Available Inventory Snapshot:`,
      ...project.units.map(
        (u) => `- Unit ${u.number}: ${u.config}, ${u.areaSqft} sq ft, ${formatPriceInr(u.pricePaise)} (${u.status})`
      ),
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.slug}-fact-sheet.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-[420px] lg:col-span-7" />
          <Skeleton className="h-[420px] lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data?.project) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Project not found"
          message="We couldn't load this project right now."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const project = data.project;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <SeoHead
        title={`${project.name} — ${project.location.name}`}
        description={`${project.name} in ${project.location.name}: ${project.configurations}, ${project.minAreaSqft}–${project.maxAreaSqft} sq ft. Live unit availability and verified documentation status.`}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Residence",
          name: project.name,
          description: project.description,
          address: {
            "@type": "PostalAddress",
            streetAddress: project.address,
            addressLocality: project.location.name,
            addressRegion: "Telangana",
            addressCountry: "IN",
          },
        }}
      />
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F4C45] hover:text-[#0A302C] mb-6"
      >
        <ArrowLeft className="h-4 w-4" /> Back to all projects
      </Link>

      {/* Main split matching page 4 bottom mockup */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="min-w-0 lg:col-span-8 space-y-6">
          <div className="overflow-hidden rounded-[14px] border border-[#D5DDD9] aspect-[16/10]">
            <ProjectPicture name={project.name} image={project.images[photo]} theme={project.heroTheme} />
          </div>

          {project.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Project photos">
              {project.images.map((url, i) => (
                <button
                  key={url}
                  type="button"
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-[8px] border-2 ${i === photo ? "border-[#4169E1]" : "border-transparent"}`}
                >
                  <img src={mediaUrl(url)} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="teal">{project.status}</Badge>
              <Badge tone="brass">{project.propertyType}</Badge>
            </div>
            <h1 className="mt-3 font-display text-[32px] leading-[40px] font-semibold text-[#0A302C]">
              {project.name}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-[15px] text-[#52635F]">
              <MapPin className="h-4 w-4 text-[#0F4C45]" />
              {[project.location.name, project.configurations].filter(Boolean).join(" | ")} |{" "}
              {project.minAreaSqft.toLocaleString("en-IN")} to{" "}
              {project.maxAreaSqft.toLocaleString("en-IN")} sq ft
            </p>
            <p className="mt-4 font-display text-[26px] font-semibold text-[#0A302C]">
              From {formatPriceInr(project.minPricePaise)}
            </p>
            {project.approvals && (
              <p className="mt-2 flex items-center gap-2 text-[14px] font-medium text-[#0F4C45]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {project.approvals}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => setVisitOpen(true)}>
                Book a site visit
              </Button>
              {project.brochureUrl ? (
                <a
                  href={mediaUrl(project.brochureUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-[52px] items-center gap-2 rounded-[8px] border border-[#D0D1DB] bg-white px-6 text-[16px] font-bold hover:bg-[#E6E6E6]"
                >
                  <Download className="h-4 w-4" /> Download brochure
                </a>
              ) : (
                <Button size="lg" variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={() => downloadFactSheet(project)}>
                  Download fact sheet
                </Button>
              )}
              <Button
                size="lg"
                variant="secondary"
                leftIcon={<Share2 className="h-4 w-4" />}
                onClick={() => createFamilyShare(project.id, project.name)}
              >
                Share shortlist
              </Button>
            </div>
            {shareUrl && (
              <div className="mt-3 rounded-[10px] border border-[#4169E1]/30 bg-[#EEF2FF] px-4 py-2.5 text-[13px] text-[#101014]">
                PII-free family share link:{" "}
                <a href={shareUrl} className="font-bold text-[#4169E1] hover:underline break-all">
                  {shareUrl}
                </a>
              </div>
            )}
            {holdNotice && (
              <div className="mt-3 rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] px-4 py-2.5 text-[13px] text-[#101014]">
                {holdNotice}
              </div>
            )}
          </div>

          <Card>
            <h2 className="text-[20px] font-bold text-[#0A302C]">Overview</h2>
            <p className="mt-2 text-[15px] leading-7 text-[#52635F]">{project.description}</p>
            <p className="mt-3 text-[14px] text-[#52635F]">
              <strong className="text-[#17211F]">Address:</strong> {project.address}
              {project.mapUrl && /^https?:/i.test(project.mapUrl) && (
                <a href={project.mapUrl} target="_blank" rel="noreferrer" className="ml-2 font-bold text-[#0F4C45] hover:underline">
                  Open map
                </a>
              )}
            </p>
            {(project.developer || project.totalAreaText) && (
              <p className="mt-1 text-[14px] text-[#52635F]">
                {[project.developer && `Developer: ${project.developer}`, project.totalAreaText && `Project area: ${project.totalAreaText}`].filter(Boolean).join(" • ")}
              </p>
            )}

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {project.highlights.length > 0 && (
                <div>
                  <h3 className="text-[15px] font-bold text-[#0A302C]">Key highlights</h3>
                  <ul className="mt-2.5 space-y-2 text-[14px] text-[#17211F]">
                    {project.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C45]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {project.amenities.length > 0 && (
                <div>
                  <h3 className="text-[15px] font-bold text-[#0A302C]">Amenities</h3>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {project.amenities.map((a) => (
                      <Badge key={a} tone="neutral">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {project.connectivity.length > 0 && (
            <Card>
              <h2 className="text-[20px] font-bold text-[#0A302C]">Nearby and connectivity</h2>
              <ul className="mt-3 grid gap-2 text-[14px] sm:grid-cols-2">
                {project.connectivity.map((c) => (
                  <li key={c} className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F4C45]" /> {c}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {project.floorPlans.length > 0 && (
            <Card>
              <h2 className="text-[20px] font-bold text-[#0A302C]">Floor plans</h2>
              <div className="mt-3 flex flex-wrap gap-3">
                {project.floorPlans.map((url, i) => (
                  <a key={url} href={mediaUrl(url)} target="_blank" rel="noreferrer" className="block rounded-[10px] border border-[#D5DDD9] p-2 text-[14px] font-medium text-[#0F4C45] hover:underline">
                    {!url.endsWith(".pdf") && <img src={mediaUrl(url)} alt="" loading="lazy" className="mb-1 h-28 w-40 object-contain" />}
                    Floor plan {i + 1}
                  </a>
                ))}
              </div>
            </Card>
          )}

          {project.videos.map((url) => (
            <ProjectVideo key={url} url={url} title={`${project.name} video`} />
          ))}

          {/* Live Interactive Unit / Plot Map */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-bold text-[#0A302C]">Live Unit Map</h2>
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                <Badge tone="teal">Available</Badge>
                <Badge tone="warm">Reserved / Hold</Badge>
                <Badge tone="neutral">Booked / Sold</Badge>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {project.units.map((u) => (
                <button
                  key={`map-${u.id}`}
                  type="button"
                  onClick={() => (u.status === "AVAILABLE" ? setHoldUnit(u) : toggleCompare(u.id))}
                  className={`rounded-[10px] border p-2.5 text-left transition-colors ${
                    u.status === "AVAILABLE"
                      ? "border-[#0F4C45]/30 bg-[#E6F4F1] hover:border-[#4169E1]"
                      : u.status === "RESERVED"
                        ? "border-[#D9A441]/50 bg-[#FFF8E6]"
                        : "border-[#D0D1DB] bg-[#F4F5F7] opacity-70"
                  }`}
                >
                  <p className="text-[13px] font-bold text-[#101014]">{u.number}</p>
                  <p className="text-[11px] text-[#3D3D47]">{u.config}</p>
                  <p className="text-[11px] font-semibold text-[#0F4C45]">{formatPriceInr(u.pricePaise, true)}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Compare up to 3 Homes + EMI Estimate */}
          {compareIds.length > 0 && (
            <Card className="space-y-3 border-[#4169E1]/40">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold text-[#101014]">
                  Compare ({compareIds.length}/3 units) — EMI is an estimate
                </h2>
                <Button variant="text" size="sm" onClick={() => setCompareIds([])}>
                  Clear
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {project.units
                  .filter((u) => compareIds.includes(u.id))
                  .map((u) => {
                    const principalInr = Math.round((u.pricePaise / 100) * 0.8);
                    const emi = calculateEmiInr(principalInr, 8.75, 20);
                    return (
                      <div key={`cmp-${u.id}`} className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3 text-[13px]">
                        <p className="font-bold text-[#101014]">Unit {u.number}</p>
                        <p className="text-[#3D3D47]">{u.config} • {u.areaSqft} sq ft</p>
                        <p className="mt-1 font-bold text-[#101014]">{formatPriceInr(u.pricePaise)}</p>
                        <p className="text-[11px] text-[#52635F]">
                          Est. EMI (80% loan, 8.75%, 20y): ₹{emi.toLocaleString("en-IN")}/mo*
                        </p>
                      </div>
                    );
                  })}
              </div>
            </Card>
          )}

          {/* Live Unit Inventory */}
          <div className="min-w-0">
            <h2 className="mb-3 text-[20px] font-bold text-[#0A302C]">
              Live unit availability
            </h2>
            <div className="overflow-x-auto rounded-[12px]">
            <Table>
              <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
                <tr>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Configuration</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Facing</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5DDD9]">
                {project.units.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-bold text-[#0A302C]">{u.number}</td>
                    <td className="px-4 py-3">{u.config}</td>
                    <td className="px-4 py-3">{u.areaSqft.toLocaleString("en-IN")} sq ft</td>
                    <td className="px-4 py-3 text-[#52635F]">{u.facing || "—"}</td>
                    <td className="px-4 py-3 font-semibold text-[#0A302C]">
                      {formatPriceInr(u.pricePaise)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          u.status === "AVAILABLE"
                            ? "teal"
                            : u.status === "RESERVED"
                              ? "warm"
                              : "neutral"
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => toggleCompare(u.id)}
                        >
                          {compareIds.includes(u.id) ? "Compared" : "Compare"}
                        </Button>
                        {u.status === "AVAILABLE" && (
                          <Button size="sm" onClick={() => setHoldUnit(u)}>
                            Request Hold
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            </div>
          </div>
        </div>

        {/* Right Site Visit & Quick Enquiry Card (TARA AI lives only as the bottom-right widget) */}
        <div className="min-w-0 lg:col-span-4 lg:sticky lg:top-[92px]">
          <Card className="space-y-4">
            <div>
              <h2 className="font-display text-[22px] font-semibold text-[#101014]">
                Interested in {project.name}?
              </h2>
              <p className="mt-1 text-[13px] text-[#3D3D47]">
                Book a guided walkthrough or request verified floor plans and live unit pricing.
              </p>
            </div>
            <EnquiryForm
              projectId={project.id}
              projectName={project.name}
              defaultLocation={project.location.name}
              compact
            />
          </Card>
        </div>
      </div>

      <Dialog
        open={visitOpen}
        onClose={() => setVisitOpen(false)}
        title={`Book a site visit — ${project.name}`}
        description="Choose your preferred date and our sales executive will confirm your slot."
      >
        <EnquiryForm
          projectId={project.id}
          projectName={project.name}
          defaultLocation={project.location.name}
        />
      </Dialog>

      <Dialog
        open={Boolean(holdUnit)}
        onClose={() => setHoldUnit(null)}
        title={`Request hold — Unit ${holdUnit?.number ?? ""}`}
        description="Staff approval is required to reserve this unit. Holds expire automatically."
      >
        <form className="space-y-4" onSubmit={(e) => submitHold(e, project.id)}>
          <Input
            label="Full name"
            required
            value={holdName}
            onChange={(e) => setHoldName(e.target.value)}
          />
          <Input
            label="Mobile number"
            required
            value={holdPhone}
            onChange={(e) => setHoldPhone(e.target.value)}
            placeholder="9876543210"
          />
          <p className="text-[13px] text-[#52635F]">By sending this request you agree that we may call or message you about this unit.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setHoldUnit(null)}>
              Cancel
            </Button>
            <Button type="submit">Submit Hold Request</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
