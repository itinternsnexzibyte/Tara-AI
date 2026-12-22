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
import { SeoHead } from "../../components/SeoHead.js";
import { apiFetch } from "../../lib/api.js";
import { ProjectPicture } from "../../components/ProjectPicture.js";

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
  images: string[];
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
      <SeoHead
        title="Hyderabad Homes, Plots & Villas"
        description="Explore residential plots, apartments, and villas across Hyderabad corridors with live pricing and admin-verified documentation."
      />
      {/* Animated Dark-Mode SaaS Hero */}
      <section className="relative tara-saas-hero text-white border-b border-[#3D3D47]/70">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 tara-grid-bg opacity-65" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 right-[10%] h-72 w-72 rounded-full bg-[#4169E1]/20 blur-3xl tara-aurora"
        />

        <div className="relative mx-auto max-w-[1280px] px-4 pt-12 pb-12 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="tara-fade-up inline-flex items-center gap-2 rounded-full border border-[#3D3D47] bg-[#18181F] px-3.5 py-1 text-[13px] font-semibold text-[#D0D1DB]">
                <span className="h-2 w-2 rounded-full bg-[#4169E1] animate-pulse" />
                Live Hyderabad Property Inventory
              </div>

              <h1 className="tara-fade-up tara-delay-1 font-display text-[34px] leading-[42px] sm:text-[48px] sm:leading-[56px] font-semibold tracking-[-0.02em] text-white">
                Find a home you can{" "}
                <span className="tara-text-gradient">walk through</span> this weekend.
              </h1>

              <p className="tara-fade-up tara-delay-2 max-w-lg text-[16px] leading-[26px] text-[#D0D1DB]">
                Plots, apartments, and villas across Hyderabad growth corridors, with
                guided site visits arranged in English or Telugu.
              </p>

              <div className="tara-fade-up tara-delay-3 flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={() => navigate("/projects")}>
                  View projects
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  className="bg-[#18181F] text-[#E6E6E6] border-[#3D3D47] hover:bg-[#252530] hover:text-white"
                  onClick={() => window.dispatchEvent(new CustomEvent("tara:open-chat"))}
                >
                  Talk to Tara
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6 tara-fade-up tara-delay-2">
              <div className="tara-float overflow-hidden rounded-[16px] border border-[#3D3D47] bg-[#18181F] aspect-[16/10] shadow-[0_28px_64px_-16px_rgba(0,0,0,0.6)]">
                <PropertyIllustration theme="lakeview" />
              </div>
            </div>
          </div>

          {/* Floating Light Neutral Search Bar */}
          <form
            onSubmit={handleSearch}
            className="tara-fade-up tara-delay-3 relative z-10 mt-10 mx-auto max-w-5xl rounded-[14px] border border-[#D0D1DB] bg-white p-5 sm:p-6 text-[#101014]"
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
                  <option value="APARTMENT">2 &amp; 3 BHK apartment</option>
                  <option value="PLOT">Open plot</option>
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
                  <option value="1800000000">Up to ₹1.8 crore</option>
                </select>
              </div>

              <Button type="submit" variant="accent" size="md" className="w-full">
                Search
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* Featured projects strip with smooth hover elevation */}
      <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
              Featured projects
            </h2>
            <p className="mt-1 text-[15px] text-[#52635F]">
              Live pricing and availability directly from our real-time inventory database.
            </p>
          </div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#0F4C45] hover:text-[#0A302C]"
          >
            View all {data?.items.length ?? ""} projects <ArrowRight className="h-4 w-4" />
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
          <ErrorState message="Could not load featured projects." onRetry={() => refetch()} />
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {data?.items.slice(0, 6).map((project) => (
              <Link
                key={project.id}
                to={`/projects/${project.slug}`}
                className="group block rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
              >
                <Card padding="none" className="tara-card-hover overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden">
                    <ProjectPicture name={project.name} image={project.images[0]} theme={project.heroTheme} className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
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
                      <span className="text-[14px] font-bold text-[#0F4C45] transition-transform duration-150 group-hover:translate-x-1">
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
          <Card className="tara-card-hover">
            <ShieldCheck className="h-6 w-6 text-[#0F4C45]" />
            <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">Admin-verified documentation</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#52635F]">
              Approval numbers and verification dates are shown only when verified by an admin.
              Tara never invents prices, availability, or regulatory claims.
            </p>
          </Card>
          <Card className="tara-card-hover">
            <MessageSquare className="h-6 w-6 text-[#0F4C45]" />
            <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">English &amp; Telugu support</h3>
            <p className="mt-2 text-[14px] leading-6 text-[#52635F]">
              Ask Tara about live flat availability, plot sizes, or weekend site visits in English
              or Telugu anytime.
            </p>
          </Card>
          <Card className="tara-card-hover">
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
