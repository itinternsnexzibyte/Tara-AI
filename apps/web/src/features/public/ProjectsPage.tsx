import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { formatPriceFrom, PAGE_SEO, PROJECT_STATUS_LABELS } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ErrorState,
  Select,
  Skeleton,
  type HeroTheme,
} from "@tara/ui";
import { SeoHead } from "../../components/SeoHead.js";
import { apiFetch } from "../../lib/api.js";
import { ProjectPicture, SampleNote } from "../../components/ProjectPicture.js";

interface ProjectItem {
  id: string;
  slug: string;
  name: string;
  location: { name: string };
  propertyType: string;
  status: string;
  developer: string | null;
  approvals: string;
  minPricePaise: number;
  configurations: string;
  images: string[];
  heroTheme: HeroTheme;
}

export function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [location, setLocation] = useState(searchParams.get("location") || "ALL");
  const [propertyType, setPropertyType] = useState(searchParams.get("propertyType") || "ALL");
  const [maxBudget, setMaxBudget] = useState(searchParams.get("maxBudgetPaise") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "ALL");

  const [keyword, setKeyword] = useState(searchParams.get("search") || "");

  const queryString = searchParams.toString();

  // Menu links change the address while this page is open; keep the form in step
  useEffect(() => {
    setLocation(searchParams.get("location") || "ALL");
    setPropertyType(searchParams.get("propertyType") || "ALL");
    setMaxBudget(searchParams.get("maxBudgetPaise") || "");
    setStatus(searchParams.get("status") || "ALL");
    setKeyword(searchParams.get("search") || "");
  }, [searchParams]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["projects-listing", queryString],
    queryFn: () =>
      apiFetch<{ items: ProjectItem[]; locations: Array<{ id: string; name: string }> }>(
        `/api/projects${queryString ? `?${queryString}` : ""}`
      ),
  });

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (location !== "ALL") next.set("location", location);
    if (propertyType !== "ALL") next.set("propertyType", propertyType);
    if (maxBudget) next.set("maxBudgetPaise", maxBudget);
    if (status !== "ALL") next.set("status", status);
    if (keyword.trim()) next.set("search", keyword.trim());
    setSearchParams(next);
  }

  function resetFilters() {
    setLocation("ALL");
    setPropertyType("ALL");
    setMaxBudget("");
    setStatus("ALL");
    setKeyword("");
    setSearchParams(new URLSearchParams());
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead {...PAGE_SEO["/projects"]} path="/projects" />
      <div className="mb-8">
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-ink">
          Projects near Hyderabad
        </h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Prices and availability come directly from the inventory database.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left filter sidebar matching page 4 mockup */}
        <aside className="lg:col-span-3">
          <Card>
            <form onSubmit={applyFilters} className="space-y-4">
              <Select
                id="search"
                label="Location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              >
                <option value="ALL">All areas</option>
                {data?.locations.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
              >
                <option value="ALL">All types</option>
                <option value="APARTMENT">Apartment</option>
                <option value="PLOT">Open plot</option>
                <option value="VILLA">Villa</option>
                <option value="INDEPENDENT_HOUSE">Independent house</option>
                <option value="GATED_COMMUNITY">Gated community</option>
                <option value="COMMERCIAL">Commercial</option>
              </Select>

              <Select
                label="Budget"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
              >
                <option value="">Any budget</option>
                <option value="400000000">Up to ₹40 lakh</option>
                <option value="800000000">Up to ₹80 lakh</option>
                <option value="1500000000">Up to ₹1.5 crore</option>
              </Select>

              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">Any status</option>
                {["READY", "ONGOING", "UPCOMING", "RESALE"].map((s) => (
                  <option key={s} value={s}>
                    {PROJECT_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>

              <Input label="Name, developer or configuration" value={keyword} onChange={(e) => setKeyword(e.target.value)} />

              <Button type="submit" className="w-full">
                Show results
              </Button>
              <Button type="button" variant="text" className="w-full" onClick={resetFilters}>
                Reset filters
              </Button>
            </form>
          </Card>
        </aside>

        {/* Project cards grid */}
        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} padding="none" className="overflow-hidden">
                  <Skeleton className="h-44 w-full rounded-none" />
                  <div className="p-4 space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : error ? (
            <ErrorState message="Could not load projects." onRetry={() => refetch()} />
          ) : !data?.items.length ? (
            <EmptyState
              title="No matching projects"
              description="Try widening your budget or selecting All areas to see all listed projects."
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {data.items.map((project, i) => (
                <Card key={project.id} padding="none" className="flex flex-col overflow-hidden">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <ProjectPicture name={project.name} image={project.images[0]} theme={project.heroTheme} eager={i === 0} />
                    <SampleNote project={project} />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-[17px] font-bold text-ink">{project.name}</h2>
                        <Badge tone="teal">{project.propertyType}</Badge>
                      </div>
                      <p className="mt-0.5 text-[14px] text-muted">{[project.developer, project.location.name].filter(Boolean).join(", ")}</p>
                      <p className="mt-1 text-[13px] text-muted">{[project.configurations, PROJECT_STATUS_LABELS[project.status]].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                      <span className="text-[16px] font-bold text-ink">
                        {formatPriceFrom(project.minPricePaise, true)}
                      </span>
                      <Link to={`/projects/${project.slug}`}>
                        <Button variant="secondary" size="sm">
                          Details
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
