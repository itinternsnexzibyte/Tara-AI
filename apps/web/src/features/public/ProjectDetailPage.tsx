import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Download, MapPin, ShieldCheck } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  Dialog,
  ErrorState,
  PropertyIllustration,
  Skeleton,
  Table,
  type HeroTheme,
} from "@tara/ui";
import { EnquiryForm } from "../../components/EnquiryForm.js";
import { TaraChatPanel } from "../../components/TaraChatPanel.js";
import { apiFetch } from "../../lib/api.js";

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
      `Approvals: ${project.approvals}`,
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
    a.download = `${project.slug}-brochure.txt`;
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
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F4C45] hover:text-[#0A302C] mb-6"
      >
        <ArrowLeft className="h-4 w-4" /> Back to all projects
      </Link>

      {/* Main split matching page 4 bottom mockup */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="overflow-hidden rounded-[14px] border border-[#D5DDD9] aspect-[16/10]">
            <PropertyIllustration theme={project.heroTheme} />
          </div>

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
              {project.location.name} | {project.configurations} |{" "}
              {project.minAreaSqft.toLocaleString("en-IN")} to{" "}
              {project.maxAreaSqft.toLocaleString("en-IN")} sq ft
            </p>
            <p className="mt-4 font-display text-[26px] font-semibold text-[#0A302C]">
              From {formatPriceInr(project.minPricePaise)}
            </p>
            <p className="mt-2 flex items-center gap-2 text-[14px] font-medium text-[#0F4C45]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {project.approvals}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => setVisitOpen(true)}>
                Book a site visit
              </Button>
              <Button
                size="lg"
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => downloadFactSheet(project)}
              >
                Download brochure
              </Button>
            </div>
          </div>

          <Card>
            <h2 className="text-[20px] font-bold text-[#0A302C]">Overview</h2>
            <p className="mt-2 text-[15px] leading-7 text-[#52635F]">{project.description}</p>
            <p className="mt-3 text-[14px] text-[#52635F]">
              <strong className="text-[#17211F]">Address:</strong> {project.address}
            </p>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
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
            </div>
          </Card>

          {/* Live Unit Inventory */}
          <div>
            <h2 className="mb-3 text-[20px] font-bold text-[#0A302C]">
              Live unit availability
            </h2>
            <Table>
              <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
                <tr>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Configuration</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Facing</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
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
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>

        {/* Right Tara AI Chat Panel */}
        <div id="tara-chat" className="lg:col-span-5 lg:sticky lg:top-[92px]">
          <TaraChatPanel projectId={project.id} projectName={project.name} />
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
    </div>
  );
}
