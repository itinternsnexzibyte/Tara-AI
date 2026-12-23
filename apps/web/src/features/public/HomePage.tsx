import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, MessageSquare, ShieldCheck } from "lucide-react";
import { formatPriceInr, whatsappUrl } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Skeleton,
} from "@tara/ui";
import { SeoHead } from "../../components/SeoHead.js";
import { PROPERTY_TYPES, useCatalogue } from "../../lib/catalogue.js";
import { ProjectPicture } from "../../components/ProjectPicture.js";

export function HomePage() {
  const navigate = useNavigate();
  const [location, setLocation] = useState("ALL");
  const [propertyType, setPropertyType] = useState("ALL");
  const [budget, setBudget] = useState("");

  const { data, isLoading, error, refetch } = useCatalogue();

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
      <section className="relative flex min-h-[680px] h-[calc(100svh-150px)] max-h-[900px] lg:min-h-[600px] items-end overflow-hidden bg-night text-white">
        <img src="/images/projects/lakeview.jpg" alt="" fetchPriority="high" className="hero-reveal absolute inset-0 h-full w-full object-cover" />
        {/* Darkens only where the header and text sit */}
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(42,13,21,0.7)_0%,rgba(42,13,21,0.3)_18%,rgba(42,13,21,0.62)_42%,rgba(42,13,21,0.92)_100%)] lg:bg-[linear-gradient(180deg,rgba(42,13,21,0.6)_0%,rgba(42,13,21,0)_28%,rgba(42,13,21,0)_60%,rgba(42,13,21,0.8)_100%),linear-gradient(90deg,rgba(42,13,21,0.78)_0%,rgba(42,13,21,0.45)_36%,rgba(42,13,21,0)_62%)]" />
        <div className="relative mx-auto w-full max-w-[1440px] px-4 pb-28 sm:px-8">
          <p className="tara-fade-up text-[11px] font-semibold tracking-[0.06em] text-white sm:text-[13px] sm:tracking-[0.12em]">DISCOVER EXCEPTIONAL REAL ESTATE IN HYDERABAD</p>
          <h1 className="tara-fade-up tara-delay-1 mt-4 max-w-[13ch] text-balance font-display text-[50px] font-medium leading-[50px] tracking-[-0.02em] sm:text-[76px] sm:leading-[74px] lg:text-[92px] lg:leading-[86px]">
            Find a Place That Defines Your Lifestyle.
          </h1>
          <div className="tara-fade-up tara-delay-2 mt-6 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-xl text-[16px] leading-7 text-white/90 sm:text-[17px]">
              Discover exceptional homes, premium residences, commercial spaces and investment opportunities across Hyderabad&apos;s most sought-after locations.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="accent" onClick={() => navigate("/projects")}>
                Explore Properties
              </Button>
              <a
                href={whatsappUrl("Hello, I would like to list my property with The Hyderabad Properties.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[52px] items-center border border-white/70 px-6 text-[15px] font-semibold transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                List Your Property
              </a>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Property search" className="relative z-10 mx-auto -mt-14 max-w-[1440px] px-4 sm:px-8">
        <form onSubmit={handleSearch} className="border-t-2 border-gold bg-white p-5 text-ink sm:p-7" style={{ boxShadow: "var(--tara-shadow-popover)" }}>
            <div className="grid gap-4 sm:grid-cols-4 sm:items-end">
              <div>
                <label
                  htmlFor="hero-location"
                  className="block text-[12px] font-medium text-muted mb-1"
                >
                  Location
                </label>
                <select
                  id="hero-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="h-11 w-full rounded-control border border-line bg-white px-3 text-[15px] font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
                  className="block text-[12px] font-medium text-muted mb-1"
                >
                  Property type
                </label>
                <select
                  id="hero-type"
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="h-11 w-full rounded-control border border-line bg-white px-3 text-[15px] font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <option value="ALL">All types</option>
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="hero-budget"
                  className="block text-[12px] font-medium text-muted mb-1"
                >
                  Budget
                </label>
                <select
                  id="hero-budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="h-11 w-full rounded-control border border-line bg-white px-3 text-[15px] font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <option value="">Any budget</option>
                  <option value="400000000">Up to ₹40 lakh</option>
                  <option value="800000000">Up to ₹80 lakh</option>
                  <option value="1800000000">Up to ₹1.8 crore</option>
                </select>
              </div>

              <Button type="submit" size="md" className="w-full">
                Search Properties
              </Button>
            </div>
        </form>
      </section>

      {/* Featured projects strip with smooth hover elevation */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-[30px] leading-[38px] font-semibold text-ink">
              Featured projects
            </h2>
            <p className="mt-1 text-[15px] text-muted">
              Live pricing and availability directly from our real-time inventory database.
            </p>
          </div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[14px] font-bold text-burgundy hover:text-ink"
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
                className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Card padding="none" className="tara-card-hover overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden">
                    <ProjectPicture name={project.name} image={project.images[0]} theme={project.heroTheme} className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[18px] font-bold text-ink group-hover:text-burgundy">
                          {project.name}
                        </h3>
                        <p className="text-[14px] text-muted">
                          {`${project.location.name}, ${project.configurations}`}
                        </p>
                      </div>
                      <Badge tone="teal">{project.status}</Badge>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
                      <span className="text-[16px] font-bold text-ink">
                        From {formatPriceInr(project.minPricePaise)}
                      </span>
                      <span className="text-[14px] font-bold text-burgundy transition-transform duration-150 group-hover:translate-x-1">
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
      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="tara-card-hover">
            <ShieldCheck className="h-6 w-6 text-burgundy" />
            <h3 className="mt-4 text-[18px] font-bold text-ink">Admin-verified documentation</h3>
            <p className="mt-2 text-[14px] leading-6 text-muted">
              Approval numbers and verification dates are shown only when verified by an admin.
              Tara never invents prices, availability, or regulatory claims.
            </p>
          </Card>
          <Card className="tara-card-hover">
            <MessageSquare className="h-6 w-6 text-burgundy" />
            <h3 className="mt-4 text-[18px] font-bold text-ink">English &amp; Telugu support</h3>
            <p className="mt-2 text-[14px] leading-6 text-muted">
              Ask Tara about live flat availability, plot sizes, or weekend site visits in English
              or Telugu anytime.
            </p>
          </Card>
          <Card className="tara-card-hover">
            <CheckCircle2 className="h-6 w-6 text-burgundy" />
            <h3 className="mt-4 text-[18px] font-bold text-ink">Consent-first follow-ups</h3>
            <p className="mt-2 text-[14px] leading-6 text-muted">
              No spam calls. We record explicit consent before outreach and honour opt-out requests
              immediately.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
