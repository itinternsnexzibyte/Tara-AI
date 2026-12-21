import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, MessageSquare, ShieldCheck } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  PropertyIllustration,
  Skeleton,
  type HeroTheme,
} from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  location: { name: string; city: string };
  propertyType: string;
  status: string;
  approvals: string;
  minPricePaise: number;
  configurations: string;
  heroTheme: HeroTheme;
}

export function HomePage() {
  const navigate = useNavigate();
  const [location, setLocation] = useState("ALL");
  const [propertyType, setPropertyType] = useState("ALL");
  const [budget, setBudget] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["public-projects-home"],
    queryFn: () =>
      apiFetch<{ items: ProjectSummary[]; locations: Array<{ id: string; name: string }> }>(
        "/api/projects"
      ),
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location !== "ALL") params.set("location", location);
    if (propertyType !== "ALL") params.set("propertyType", propertyType);
    if (budget) params.set("maxBudgetPaise", budget);
    navigate(`/projects?${params.toString()}`);
  }

  return (
    <div>
      {/* Hero section matching page 1 mockup */}
      <section className="mx-auto max-w-[1280px] px-4 pt-8 pb-6 sm:px-6 lg:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-display text-[32px] leading-[40px] sm:text-[48px] sm:leading-[56px] font-semibold tracking-[-0.02em] text-[#0A302C]">
              Find a home you can walk through this weekend.
            </h1>
            <p className="max-w-lg text-[16px] leading-[26px] text-[#52635F]">
              Approved plots and apartments around Hyderabad, with site visits arranged in English
              or Telugu.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="lg" onClick={() => navigate("/projects")}>
                View projects
              </Button>
              <Button
                size="lg"
                variant="secondary"
                onClick={() => navigate("/projects/lakeview-residency#tara-chat")}
              >
                Talk to Tara
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[14px] border border-[#D5DDD9] bg-[#D8E5DF] aspect-[16/10]">
              <PropertyIllustration theme="lakeview" />
            </div>
          </div>
        </div>

        {/* Floating Search Bar matching page 1 mockup */}
        <form
          onSubmit={handleSearch}
          className="relative z-10 mt-8 lg:-mt-8 mx-auto max-w-5xl rounded-[14px] border border-[#D5DDD9] bg-white p-4 sm:p-5"
          style={{ boxShadow: "var(--tara-shadow-popover)" }}
        >
          <div className="grid gap-4 sm:grid-cols-4 sm:items-end">
            <div>
              <label
                htmlFor="hero-location"
                className="block text-[12px] font-medium text-[#52635F] mb-1"
              >
                Location
              </label>
              <select
                id="hero-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-11 w-full rounded-[8px] border border-[#D5DDD9] bg-white px-3 text-[15px] font-bold text-[#17211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
              >
                <option value="ALL">All Hyderabad areas</option>
                {data?.locations.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="hero-type"
                className="block text-[12px] font-medium text-[#52635F] mb-1"
              >
                Property type
              </label>
              <select
                id="hero-type"
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="h-11 w-full rounded-[8px] border border-[#D5DDD9] bg-white px-3 text-[15px] font-bold text-[#17211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
              >
                <option value="ALL">All types</option>
                <option value="APARTMENT">2 & 3 BHK apartment</option>
                <option value="PLOT">HMDA open plot</option>
                <option value="VILLA">4 BHK villa</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="hero-budget"
                className="block text-[12px] font-medium text-[#52635F] mb-1"
              >
                Budget
              </label>
              <select
                id="hero-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="h-11 w-full rounded-[8px] border border-[#D5DDD9] bg-white px-3 text-[15px] font-bold text-[#17211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
              >
                <option value="">Any budget</option>
                <option value="400000000">Up to ₹40 lakh</option>
                <option value="800000000">Up to ₹80 lakh</option>
                <option value="1500000000">Up to ₹1.5 crore</option>
              </select>
            </div>

            <Button type="submit" variant="accent" size="md" className="w-full">
              Search
            </Button>
          </div>
        </form>
      </section>

      {/* Featured projects strip */}
      <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
              Featured projects
            </h2>
            <p className="mt-1 text-[15px] text-[#52635F]">
              Live pricing and availability directly from our inventory database.
            </p>
          </div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#0F4C45] hover:text-[#0A302C]"
          >
            View all projects <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} padding="none" className="overflow-hidden">
                <Skeleton className="h-48 w-full rounded-none" />
                <div className="p-5 space-y-3">
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </Card>
            ))}
          </div>
        ) : error ? (
          <ErrorState
            message="Could not load featured projects."
            onRetry={() => refetch()}
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {data?.items.slice(0, 3).map((project) => (
              <Link
                key={project.id}
                to={`/projects/${project.slug}`}
                className="group block rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
              >
                <Card
                  padding="none"
                  className="overflow-hidden transition-colors duration-150 group-hover:border-[#0F4C45]"
                >
                  <div className="aspect-[16/10] overflow-hidden">
                    <PropertyIllustration theme={project.heroTheme} />
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[18px] font-bold text-[#0A302C] group-hover:text-[#0F4C45]">
                          {project.name}
                        </h3>
                        <p className="text-[14px] text-[#52635F]">
                          {project.location.name} • {project.configurations}
                        </p>
                      </div>
                      <Badge tone="teal">{project.status}</Badge>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#D5DDD9] pt-4">
                      <span className="text-[16px] font-bold text-[#0A302C]">
                        From {formatPriceInr(project.minPricePaise)}
                      </span>
                      <span className="text-[14px] font-bold text-[#0F4C45]">
                        Details →
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Calm trust pillars */}
      <section className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <ShieldCheck className="h-6 w-6 text-[#0F4C45]" />
            <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">Verified approvals only</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#52635F]">
              Every project carries clear HMDA, GHMC, or TS RERA documentation. Tara never invents
              prices or unverified claims.
            </p>
          </Card>
          <Card>
            <MessageSquare className="h-6 w-6 text-[#0F4C45]" />
            <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">English & Telugu support</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#52635F]">
              Ask Tara about live flat availability, plot sizes, or weekend site visits in English
              or Telugu anytime.
            </p>
          </Card>
          <Card>
            <CheckCircle2 className="h-6 w-6 text-[#0F4C45]" />
            <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">Consent-first follow-ups</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#52635F]">
              No spam calls. We record explicit consent before outreach and honour opt-out requests
              immediately.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
